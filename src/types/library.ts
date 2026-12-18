// Shapes returned by the server's /library endpoints (books come from IslamHouse.com).

export type LibraryBook = {
  id: number;
  title: string;
  description: string | null;
  cover: string | null;
  authors: string[];
  language: string;
  pdf: { url: string; size: string | null };
  source: string;
  source_url: string;
};

export type LibraryBookPage = {
  docs: LibraryBook[];
  page: number;
  pages: number;
  hasNextPage: boolean;
};

export type LibraryCategory = {
  id: number;
  title: string;
  children: { id: number; title: string }[];
};
