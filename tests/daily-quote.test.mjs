import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteForDate,untilMidnight} from '../js/daily-quote.js';
import {dailyQuotes} from '../js/daily-quotes-data.js';
test('366 dates, KST midnight, year rollover and leap day',()=>{
 assert.equal(dailyQuotes.length,366);
 assert.equal(quoteForDate(new Date('2026-11-27T14:59:59Z')).date,'11-27');
 assert.equal(quoteForDate(new Date('2026-11-27T15:00:00Z')).date,'11-28');
 assert.equal(untilMidnight(new Date('2026-11-27T14:59:59Z')),1050);
 assert.equal(quoteForDate(new Date('2026-12-31T15:00:00Z')).date,'01-01');
 assert.equal(quoteForDate(new Date('2028-02-29T03:00:00Z')).date,'02-29');
 assert.equal(quoteForDate(new Date('2028-02-29T15:00:00Z')).date,'03-01');
 for(const row of dailyQuotes) assert.ok(row.quote && row.author && row.title);
});

test('윤년 전용 문장은 평년에는 표시되지 않는다',()=>{
 assert.equal(quoteForDate(new Date('2028-02-28T15:00:00Z')).author,'칼릴 지브란');
 assert.equal(quoteForDate(new Date('2028-02-28T15:00:00Z')).title,'예언자');
 assert.equal(quoteForDate(new Date('2027-02-28T15:00:00Z')).date,'03-01');
});
