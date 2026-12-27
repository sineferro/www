// The date of a piece of news is a day, and starts at midnight UTC. One to come goes out with the first build of that day. Until then the
// piece shows on the dev server and in previews.
export const isScheduled = (date: Date, now = new Date()) => date > now;

export const day = (date: Date) => date.toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' });

/** What stands for the date of a piece. */
export const dated = (date: Date, now?: Date) => (isScheduled(date, now) ? `Scheduled for ${day(date)}` : day(date));
