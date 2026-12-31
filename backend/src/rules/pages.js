// Long lists are divided into pages (FR-28). A page that does not exist becomes the last one.
export function pageOf(total, page, size) {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  return { page: current, pages, skip: (current - 1) * size };
}
