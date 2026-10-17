export function availabilitySlotIdToIso(slotId: string): string {
  const separator = slotId.lastIndexOf("-");
  if (separator < 0) throw new Error("Availability block is invalid.");
  const date = slotId.slice(0, separator);
  const time = slotId.slice(separator + 1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:[03]0$/.test(time)) {
    throw new Error("Availability block is invalid.");
  }
  return sydneyDateTimeLocalToIso(`${date}T${time}`);
}

export function sydneyDateTimeLocalToIso(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Date and time must be valid.");
  const target = match.slice(1).map(Number);
  const [year, month, day, hour, minute] = target;
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = targetAsUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-AU", {
      timeZone: "Australia/Sydney",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(candidate));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const formattedAsUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    const difference = formattedAsUtc - targetAsUtc;
    if (difference === 0) return new Date(candidate).toISOString();
    candidate -= difference;
  }

  const finalParts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(candidate));
  const finalValues = Object.fromEntries(finalParts.map((part) => [part.type, part.value]));
  if (
    Number(finalValues.year) !== year ||
    Number(finalValues.month) !== month ||
    Number(finalValues.day) !== day ||
    Number(finalValues.hour) !== hour ||
    Number(finalValues.minute) !== minute
  ) {
    throw new Error("That local time does not exist in Australia/Sydney because of a clock change.");
  }
  return new Date(candidate).toISOString();
}

export function isoToSydneyDateTimeLocal(value: string): string {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export function isAvailabilityBlockInWindow(
  slotId: string,
  windowStart: string,
  windowEnd: string,
): boolean {
  try {
    const startsAt = Date.parse(availabilitySlotIdToIso(slotId));
    const windowStartAt = Date.parse(toIso(windowStart));
    const windowEndAt = Date.parse(toIso(windowEnd));
    return (
      startsAt >= windowStartAt &&
      startsAt + 30 * 60_000 <= windowEndAt
    );
  } catch {
    return false;
  }
}

function toIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ? sydneyDateTimeLocalToIso(value)
    : value;
}

export function hasConsecutiveAvailability(
  slotIds: string[],
  durationMinutes: number,
): boolean {
  const requiredBlocks = Math.ceil(durationMinutes / 30);
  const timestamps = slotIds
    .flatMap((slotId) => {
      try {
        return [Date.parse(availabilitySlotIdToIso(slotId))];
      } catch {
        return [];
      }
    })
    .sort((first, second) => first - second);
  const available = new Set(timestamps);
  return timestamps.some((start) =>
    Array.from({ length: requiredBlocks }, (_, index) =>
      start + index * 30 * 60_000,
    ).every((slot) => available.has(slot)),
  );
}
