import type { Memory, MemoryDayGroup } from '@/types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function dayLabel(dateInput: string | Date): string {
  const date = new Date(dateInput);
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return WEEKDAYS[target.getDay()]!;
  return `${MONTHS[target.getMonth()]} ${target.getDate()}`;
}

export function groupMemoriesByDay(memories: Memory[]): MemoryDayGroup[] {
  const groups: MemoryDayGroup[] = [];
  for (const m of memories) {
    const label = dayLabel(m.created_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.memories.push(m);
    } else {
      groups.push({ label, memories: [m] });
    }
  }
  return groups;
}

export function formatTime(dateInput: string | Date): string {
  const d = new Date(dateInput);
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const min = d.getMinutes().toString().padStart(2, '0');
  return `${h}:${min} ${ampm}`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 18) return 'Good Afternoon';
  return 'Good Evening';
}
