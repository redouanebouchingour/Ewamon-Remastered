/** What E would do here and now, as the world's prompt says it: on a phone it is the name on the big button (touch/TouchControls.tsx). */
import { create } from 'zustand';
import { ofAccount } from './account';

export interface ActionPrompt {
  readonly verb: string;
  readonly target: string;
}

export const usePromptStore = create<{ readonly prompt: ActionPrompt | null }>()(() => ({ prompt: null }));

ofAccount(usePromptStore);
