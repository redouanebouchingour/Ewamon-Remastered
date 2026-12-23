"""Records with Qwen3-TTS on the processor, fully offline. Started by record.mjs, which decides what to record.

  synth.py design JOBS.json     make reference clips: [{file, voice, text, seed, frames}]
  synth.py lines  JOBS.json     speak lines in a voice's reference: [{id, file, voice, text, seed, frames, ref}]

The model, its Python and the recordings live under EWA_VOICE_HOME (default ~/ewamon-voice). A file that exists is skipped, and
so is a line whose accepted take exists (--accepted: a JSON object id -> file). A wav appears under its name only when it is whole.
Exit codes: 0 all done, 10 stopped between two lines (the STOP file, --until, or the parent is gone), 11 too little memory or a
model already at work: nothing was loaded.
"""
import argparse, json, os, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("EWA_VOICE_HOME") or Path.home() / "ewamon-voice")
WORK = HOME / "output" / "cutscenes"
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", GRADIO_ANALYTICS_ENABLED="False",
                  HF_HUB_DISABLE_TELEMETRY="1")

import psutil

ap = argparse.ArgumentParser()
ap.add_argument("kind", choices=["design", "lines"])
ap.add_argument("jobs")
ap.add_argument("--voices", default=str(HERE / "voices.json"))
ap.add_argument("--accepted", default=str(WORK / "accepted.json"))
ap.add_argument("--stop", default=str(HOME / "output" / "STOP"))
ap.add_argument("--until", type=float, help="unix time after which no new line starts")
ap.add_argument("--parent", type=int, help="end when this process is gone")
ap.add_argument("--threads", type=int, default=5)
ap.add_argument("--dtype", choices=["float32", "bfloat16"], default="bfloat16",
                help="language model part: bfloat16 peaks near 7 GB, float32 is about a third faster and peaks near 13 GB")
ap.add_argument("--min-free-gb", type=float, default=float(os.environ.get("EWA_VOICE_MIN_FREE_GB", "10")))
args = ap.parse_args()

def why_stop():
    if Path(args.stop).exists():
        return "the STOP file is there"
    if args.until and time.time() >= args.until:
        return "the time is up"
    if args.parent and not psutil.pid_exists(args.parent):
        return "the pipeline that started this is gone"

def stop_if_asked():
    why = why_stop()
    if why:
        print(f"STOPPED: {why}. What is recorded stays; start again to go on.", flush=True)
        sys.exit(10)

def refuse(why):
    print(f"REFUSED: {why}. Nothing was loaded.", flush=True)
    sys.exit(11)

def done(job):
    take = accepted.get(job.get("id"))
    return Path(job["file"]).exists() or bool(take and (WORK / "takes" / take).exists())

accepted = json.loads(Path(args.accepted).read_text(encoding="utf-8")) if Path(args.accepted).exists() else {}
todo = [j for j in json.loads(Path(args.jobs).read_text(encoding="utf-8")) if not done(j)]
if not todo:
    sys.exit(0)
stop_if_asked()

me = psutil.Process()
me.nice(psutil.BELOW_NORMAL_PRIORITY_CLASS if os.name == "nt" else 10)
WORK.mkdir(parents=True, exist_ok=True)

# one model at a time: the lock holds who has it, and a lock whose process is gone does not count
LOCK = WORK / "synth.lock"
try:
    pid, born = json.loads(LOCK.read_text())
    if psutil.pid_exists(pid) and abs(psutil.Process(pid).create_time() - born) < 1:
        refuse(f"another recording is running (process {pid})")
except (OSError, ValueError, psutil.NoSuchProcess):
    pass
free = psutil.virtual_memory().available / 1e9
if free < args.min_free_gb:
    refuse(f"{free:.1f} GB of memory free, {args.min_free_gb:g} GB needed")
LOCK.write_text(json.dumps([me.pid, me.create_time()]))

import torch
torch.set_num_threads(args.threads)
torch.set_num_interop_threads(1)
import soundfile as sf
from qwen_tts import Qwen3TTSModel

low = {"free": free}
def watch():
    while True:
        low["free"] = min(low["free"], psutil.virtual_memory().available / 1e9)
        time.sleep(0.5)
threading.Thread(target=watch, daemon=True).start()

def log(**row):
    row.update(at=time.strftime("%Y-%m-%d %H:%M:%S"), dtype=args.dtype, threads=args.threads,
               lowest_free_gb=round(low["free"], 2))
    mem = me.memory_info()
    if hasattr(mem, "peak_wset"):
        row.update(peak_rss_gb=round(mem.peak_wset / 1e9, 2), peak_commit_gb=round(mem.peak_pagefile / 1e9, 2))
    with open(WORK / "runs.jsonl", "a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(row) + "\n")

def load(name):
    t = time.perf_counter()
    m = Qwen3TTSModel.from_pretrained(str(HOME / "models" / name), device_map="cpu",
                                      dtype=getattr(torch, args.dtype), attn_implementation="sdpa")
    m.model.speech_tokenizer.model.float()  # its convolutions are about 35 times slower in bfloat16 on AVX2
    log(event="load", model=name, seconds=round(time.perf_counter() - t, 1))
    return m

def record(n, job, fn):
    out = Path(job["file"])
    torch.manual_seed(job["seed"])
    t, c = time.perf_counter(), me.cpu_times()
    with torch.inference_mode():
        wavs, sr = fn(max_new_tokens=job["frames"])
    s, d = time.perf_counter() - t, me.cpu_times()
    out.parent.mkdir(parents=True, exist_ok=True)
    part = out.with_suffix(".part")
    sf.write(str(part), wavs[0], sr, subtype="PCM_16", format="WAV")
    os.replace(part, out)
    speech = len(wavs[0]) / sr
    log(event=args.kind, file=out.name, chars=len(job["text"]), seed=job["seed"], compute_s=round(s, 1),
        speech_s=round(speech, 2), ratio=round(s / speech, 2), cpu_s=round(d.user + d.system - c.user - c.system, 1))
    print(f"[{n}/{len(todo)}] {out.stem}: {speech:.1f} s of speech in {s:.0f} s", flush=True)

try:
    voices = json.loads(Path(args.voices).read_text(encoding="utf-8"))
    model = load("Qwen3-TTS-12Hz-1.7B-VoiceDesign" if args.kind == "design" else "Qwen3-TTS-12Hz-1.7B-Base")
    prompts = {}
    for n, job in enumerate(todo, 1):
        stop_if_asked()
        v = voices[job["voice"]]
        if args.kind == "design":
            record(n, job, lambda **k: model.generate_voice_design(
                text=job["text"], language=v["language"], instruct=v["description"], **k))
            continue
        if job["voice"] not in prompts:
            prompts[job["voice"]] = model.create_voice_clone_prompt(ref_audio=job["ref"], ref_text=v["ref_text"])
        record(n, job, lambda **k: model.generate_voice_clone(
            text=job["text"], language=v["language"], voice_clone_prompt=prompts[job["voice"]], **k))
finally:
    LOCK.unlink(missing_ok=True)
