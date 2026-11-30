import { format } from "date-fns";

function formatDate(value: string, pattern: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, pattern);
}

export const getDateFormat = (doc) => {
  if (doc.embargo && !doc.published) {
    return "embargo";
  } else if (doc.published) {
    return "published";
  } else {
    return "";
  }
};

export const getDateText = (doc) => {
  let date = "";
  if (doc.embargo && !doc.published) {
    if (doc.embargoDate !== "") {
      const dateLabel = formatDate(doc.embargoDate, "MMM d, yyyy");
      const timeLabel = formatDate(doc.embargoDate, "h:mm aa");
      date = dateLabel && timeLabel ? `${dateLabel} | ${timeLabel}` : "";
    } else {
      date = doc.embargoNotes;
    }
  } else if (doc.published) {
    if (doc.publishedDate) date = formatDate(doc.publishedDate, "MMM d, yyyy");
  }
  return date;
};

export const isHighPriority = (doc) => {
  if (doc.published) return false;
  if (doc.highPriority) {
    return true;
  } else if (doc.deadline && doc.deadline !== "") {
    let today = new Date();
    let tomorrow = new Date(today);
    let deadline = new Date(doc.deadline);
    tomorrow.setDate(today.getDate() + 1);
    let hp = false;

    if (deadline == today || deadline == tomorrow) {
      hp = true;
    }

    return hp;
  }
};
