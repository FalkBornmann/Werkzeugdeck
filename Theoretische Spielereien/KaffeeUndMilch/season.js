// The annual season follows the calendar in Germany, regardless of browser timezone.
const berlinCalendar = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Europe/Berlin',
  month:'numeric',
  day:'numeric'
});

export function isChristmasSeason(date = new Date()) {
  const parts = berlinCalendar.formatToParts(date);
  const month = Number(parts.find(part => part.type === 'month').value);
  const day = Number(parts.find(part => part.type === 'day').value);
  return month === 12 || (month === 1 && day <= 6);
}

export function seasonalChoices(christmas) {
  return {
    base:christmas ? ['coffee','tea','cocoa','mulledWine','punch'] : ['coffee','tea'],
    extra:christmas ? ['milk','cream','water','orange','rum','amaretto'] : ['milk','cream','water'],
    experiments:christmas ? ['coffee','mulledWine','cocoa','punch'] : ['coffee']
  };
}
