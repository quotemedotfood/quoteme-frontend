// What the chef sees while a PDF, photo, or link is being read (about 50 s
// for a two-page menu). The server sends nothing until it is done, so these
// steps are time-based and worded as what usually happens, not as live
// progress.
import { Loader2 } from 'lucide-react';
import { useElapsed } from '../hooks/useElapsed';
import { formatElapsed } from '../utils/quoteEstimate';

export function readingStepFor(elapsedMs: number): { title: string; detail: string } {
  if (elapsedMs < 5_000) {
    return { title: 'Opening your menu', detail: 'Reading a menu usually takes under a minute.' };
  }
  if (elapsedMs < 25_000) {
    return { title: 'Reading the dishes and prices', detail: 'Reading a menu usually takes under a minute.' };
  }
  if (elapsedMs < 75_000) {
    return { title: 'Still reading', detail: 'Long menus, or menus with a wine list, take about a minute.' };
  }
  return { title: 'Still reading', detail: 'This one is taking longer than most. You can wait, or paste the menu text below instead.' };
}

export function MenuReadingProgress({ active }: { active: boolean }) {
  const elapsed = useElapsed(active);
  const step = readingStepFor(elapsed);
  return (
    <div className="flex flex-col items-center gap-1.5" role="status" aria-live="polite">
      <Loader2 className="w-6 h-6 animate-spin text-[#A5CFDD]" />
      <p className="text-sm font-medium text-gray-700">{step.title}</p>
      <p className="text-xs text-gray-500 max-w-xs">{step.detail}</p>
      <p className="text-xs text-gray-400 tabular-nums" data-testid="reading-elapsed">{formatElapsed(elapsed)}</p>
    </div>
  );
}
