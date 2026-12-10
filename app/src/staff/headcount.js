export function getHeadcount(students, checkins, alertId) {
  const reportedByUid = new Map();
  if (alertId) {
    for (const checkin of checkins) {
      if (checkin.alertId !== alertId) continue;
      const previous = reportedByUid.get(checkin.uid);
      if (!previous || checkin.tappedAt > previous.tappedAt) reportedByUid.set(checkin.uid, checkin);
    }
  }
  const reported = [];
  const awaiting = [];
  for (const student of students ?? []) {
    const checkin = reportedByUid.get(student.uid);
    if (checkin) reported.push({ ...student, checkin });
    else awaiting.push(student);
  }
  reported.sort((left, right) => left.checkin.tappedAt - right.checkin.tappedAt);
  return { reported, awaiting };
}
