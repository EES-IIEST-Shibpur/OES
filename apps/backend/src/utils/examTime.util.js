export const getHardEndTime = (exam, attempt) => {
  const extraMs = Math.max(0, Number(attempt?.extraTimeMinutes) || 0) * 60 * 1000;

  const durationEnd = new Date(
    new Date(attempt.startedAt).getTime() +
      exam.durationMinutes * 60 * 1000 +
      extraMs
  );

  const windowEnd = new Date(new Date(exam.endTime).getTime() + extraMs);

  return new Date(Math.min(windowEnd.getTime(), durationEnd.getTime()));
};