import { dailyQuotes } from './daily-quotes-data.js';
const byDate = new Map(dailyQuotes.map(row => [row.date, row]));
const DAY = 86400000, KST = 9 * 3600000;
export function quoteForDate(now = new Date()) {
  const date = new Date(now.getTime() + KST).toISOString().slice(5, 10);
  return byDate.get(date);
}
export function untilMidnight(now = new Date()) {
  return DAY - ((now.getTime() + KST) % DAY) + 50;
}
export function mountDailyQuote(container) {
  let timer, current;
  function update() {
    clearTimeout(timer);
    const now = new Date(), row = quoteForDate(now);
    if (row !== current) {
      const quote = document.createElement('blockquote');
      quote.textContent = row.quote;
      const author = document.createElement('p');
      author.className = 'daily-quote-author';
      author.textContent = row.author;
      const title = document.createElement('cite');
      title.className = 'daily-quote-title';
      title.textContent = `『${row.title}』`;
      container.replaceChildren(quote, author, title);
      current = row;
    }
    timer = setTimeout(update, untilMidnight(now));
  }
  const resume = () => { if (!document.hidden) update(); };
  window.addEventListener('focus', update);
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', resume);
  update();
  return () => {
    clearTimeout(timer);
    window.removeEventListener('focus', update);
    window.removeEventListener('pageshow', update);
    document.removeEventListener('visibilitychange', resume);
  };
}
