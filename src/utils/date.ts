import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

export const taipei = 'Asia/Taipei';
export const dateText = (date: string) =>
  dayjs(date).tz(taipei).format('YYYY-MM-DD HH:mm');
