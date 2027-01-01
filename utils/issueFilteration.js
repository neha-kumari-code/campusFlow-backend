export const filterIssueByStatus = (issues) => {
  return issues.reduce(
    (counts, issue) => {
      if (issue.status === "reported") counts.reportedCnt++;
      else if (issue.status === "in_progress") counts.inProgressCnt++;
      else if (issue.status === "resolved") counts.resolvedCnt++;

      return counts;
    },
    {
      reportedCnt: 0,
      inProgressCnt: 0,
      resolvedCnt: 0,
    },
  );
};
