const istTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata',
})

export function formatIST(date) {
  return istTime.format(date) + ' IST'
}
