import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { LibraryBookPage, LibraryCategory } from '@/types/library';

const STALE_TIME = 60 * 60 * 1000;

export function useLibraryCategories(lang: string) {
  return useQuery({
    queryKey: ['library', 'categories', lang],
    staleTime: STALE_TIME,
    queryFn: () => api.get<LibraryCategory[]>('/library/categories', { params: { lang } }).then((r) => r.data),
  });
}

export function useLibraryBooks(lang: string, categoryId: number | null) {
  return useInfiniteQuery({
    queryKey: ['library', 'books', lang, categoryId],
    staleTime: STALE_TIME,
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api
        .get<LibraryBookPage>('/library/books', {
          params: { lang, page: pageParam, ...(categoryId && { category_id: categoryId }) },
        })
        .then((r) => r.data),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
    // Their list can shift by a book between pages; the same book must not appear twice.
    select: (data) => [...new Map(data.pages.flatMap((p) => p.docs).map((b) => [b.id, b])).values()],
  });
}
