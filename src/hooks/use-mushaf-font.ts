import { useQuery } from '@tanstack/react-query';

import { ensurePageFont, ensureSurahNamesFont } from '@/lib/mushaf-fonts';

export const mushafFontQuery = (page: number) => ({
  queryKey: ['mushaf-font', page],
  queryFn: () => ensurePageFont(page),
  staleTime: Infinity,
  retry: 1,
});

/** The font family for a mushaf page once it is ready; `failed` when it could not be loaded. */
export function useMushafFont(page: number, enabled = true) {
  const { data, isError } = useQuery({ ...mushafFontQuery(page), enabled });
  return { family: data, failed: isError };
}

export function useSurahNamesFont() {
  const { data } = useQuery({
    queryKey: ['mushaf-font', 'surah-names'],
    queryFn: ensureSurahNamesFont,
    staleTime: Infinity,
    retry: 1,
  });
  return data;
}
