/** "FULL_TIME" becomes "Full time". */
export function label(value: string) {
  const known: Record<string, string> = { HR: 'HR', VP: 'VP', C_LEVEL: 'C-level', ONSITE: 'On-site' };
  const text = value.toLowerCase().replace(/_/g, ' ');
  return known[value] ?? text.charAt(0).toUpperCase() + text.slice(1);
}

export const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('');

/** The company to name beside the logo or a job. The demo company is Talentrix itself, so it needs no label. */
export const employer = (name: string | undefined) => (name === 'Talentrix' ? undefined : name);

/** In the reader's own time zone, which the text names. */
export const dateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });

export const date = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Value for a datetime-local input, in local time. */
export function localInput(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const daysSince = (value: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));

export const place = (l: { city: string; country: string }) => [l.city, l.country].filter(Boolean).join(', ');

export function salary(range: { min: number; max: number; currency: string } | null) {
  if (!range) return null;
  const format = (n: number) => {
    try {
      return n.toLocaleString('en-US', { style: 'currency', currency: range.currency, maximumFractionDigits: 0 });
    } catch {
      return `${range.currency} ${n.toLocaleString('en-US')}`;
    }
  };
  return `${format(range.min)} - ${format(range.max)}`;
}

/** Opens the reader's email app with a message ready to send. */
export const mailto = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
