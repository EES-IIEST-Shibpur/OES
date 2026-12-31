const PAGE_SIZE = 100; // backend maximum

/**
 * Load the whole question bank. The API caps each page at 100 questions.
 */
export async function fetchAllQuestions(apiFetch) {
  const byId = new Map();
  let page = 1;
  let totalPages = 1;

  do {
    const res = await apiFetch(`/api/question/all?limit=${PAGE_SIZE}&page=${page}`);
    (res.data?.data || []).forEach((q) => byId.set(q.id, q));
    totalPages = res.data?.pagination?.totalPages || 1;
    page += 1;
  } while (page <= totalPages);

  return [...byId.values()];
}
