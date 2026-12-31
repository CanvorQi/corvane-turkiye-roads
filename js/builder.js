// Builds the bodies of the traffic and the places of their lamps away from the game's own thread, as one takes longer than a whole picture may.
import { FLEET, plainVehicle } from './fleet.js';
import { lampKit } from './body.js';

addEventListener('message', e => {
  const [model, paint] = e.data, data = plainVehicle(model, paint);
  postMessage({ model, paint, data, lamps: FLEET[model].build ? null : lampKit(FLEET[model].spec) }, [data.buffer]);
});
