import {currentSeries, seriesPage} from './model.js?v=reading-batch-1';

export const storyPage = (id = currentSeries) => seriesPage('series.html', id);
export const authorPage = (id = currentSeries, values = {}) =>
  'author.html?' + new URLSearchParams({...values, series: id});
