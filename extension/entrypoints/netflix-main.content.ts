import { hookManifests, isToNetflix, NetflixAgent, playerOf, titleOf } from '../src/surfaces/netflix/adapter';

export default defineContentScript({
  matches: ['*://www.netflix.com/*'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    const agent = new NetflixAgent({
      getPlayer: () => playerOf(window),
      getTitle: (movieId) => titleOf(window, movieId),
      post: (message) => window.postMessage(message, location.origin),
    });
    hookManifests(JSON, (response) => agent.onManifest(response));
    window.addEventListener('message', (event) => {
      if (event.source === window && isToNetflix(event.data)) agent.onMessage(event.data);
    });
  },
});
