import {createTmdbService} from './tmdb-service';
import {spotifyCatalog} from './spotify-catalog-server';
import {booksService} from './books-service';

export type CoverArt = {src: string; title: string} | null;
export type CultureArt = {cinema: CoverArt; music: CoverArt; books: CoverArt};

const tmdb = createTmdbService({key: () => process.env.TMDB_API_KEY});
const https = (url: string | null | undefined) => url ? url.replace(/^http:\/\//, 'https://') : null;
function within<T>(task: Promise<T>, ms = 2500): Promise<T> {
  return Promise.race([task, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

/** Capas reais do catálogo (TMDB, Spotify, Google Books/Open Library). Cada uma cai para null sem derrubar a página. */
export async function loadCultureArt(): Promise<CultureArt> {
  const [movies, tracks, books] = await Promise.allSettled([
    within(tmdb.get()),
    within(spotifyCatalog.search('year:2026')),
    within(booksService.list('subject:fiction')),
  ]);
  const movie = movies.status === 'fulfilled' ? movies.value.items.find(item => item.posterUrl) : undefined;
  const track = tracks.status === 'fulfilled' ? tracks.value.find(item => item.cover) : undefined;
  const book = books.status === 'fulfilled' ? books.value.results.find(item => item.thumbnail) : undefined;
  return {
    cinema: movie?.posterUrl ? {src: https(movie.posterUrl)!, title: movie.title} : null,
    music: track?.cover ? {src: https(track.cover)!, title: track.name} : null,
    books: book?.thumbnail ? {src: https(book.thumbnail)!.replace('&edge=curl', ''), title: book.title} : null,
  };
}
