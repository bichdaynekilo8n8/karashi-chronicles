import {currentSeries, seriesPage} from './model.js?v=uv-library';

export const storyPage = (id = currentSeries) => seriesPage('series.html', id);
export const authorPage = (id = currentSeries, values = {}) =>
  'author.html?' + new URLSearchParams({...values, series: id});
