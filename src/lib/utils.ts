import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function capitalizeName(name: string): string {
  if (!name) return name;
  return name
    .trim()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function formatDateCustom(date: Date | string): string {
  const d = new Date(date);
  const day = d.getDate();
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();

  // Check if the date has a time component (not just midnight)
  const hours = d.getHours();
  const minutes = d.getMinutes();

  if (hours === 0 && minutes === 0) {
    // Date only
    return `${day} ${month}, ${year}`;
  } else {
    // Date with time
    const timeString = d.toLocaleString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    return `${day} ${month}, ${year} ${timeString}`;
  }
}
