/** Forge function entry points (referenced from manifest.yml). */
import { ensureReady } from './service';

export { handler as resolver } from './resolvers';
export {
  listExhibitionsAction,
  forecastAction,
  substitutesAction,
  createTasksAction,
  searchWorldAction,
} from './actions';
export { publicApi } from './webtrigger';

/** Runs schema migrations and seeds the fictional demo on install/upgrade. */
export async function lifecycle(): Promise<void> {
  try {
    await ensureReady();
  } catch (e) {
    console.error('[lifecycle] setup failed', e instanceof Error ? e.name : '');
  }
}
