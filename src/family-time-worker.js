import './vendor/astronomy.js';
import {findFamilyTimeSuggestions} from './family-time-search.js';

self.onmessage = ({data}) => {
 try {
  const suggestions = findFamilyTimeSuggestions(data.input, self.Astronomy, data.options);
  self.postMessage({suggestions});
 } catch (error) {
  self.postMessage({error:error.message});
 }
};
