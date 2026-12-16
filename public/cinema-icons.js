(function(w){var paths={"home":"m3 10 9-7 9 7v11h-6v-7H9v7H3z","live":"M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M4 4a12 12 0 0 0 0 16 M20 4a12 12 0 0 1 0 16 M12 10v10","movie":"M3 4h18v16H3z M3 9h18 M7 4v5 M12 4v5 M17 4v5","series":"M3 4h18v14H3z M8 22h8 M12 18v4","favorites":"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z","radio":"M3 8h18v13H3z M5 8l13-5 M7 12v5 M13 12h5 M13 16h5","continue":"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2","downloads":"M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h6v6h-6z","settings":"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z","search":"M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6"};paths.favorites="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z";paths.support="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z";paths.more='M4 12h.1 M12 12h.1 M20 12h.1';paths.remote='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M12 6v4 M10 8h4 M9 15h.1 M15 15h.1 M12 18h.1';var tvPaths={
 live:'M3 6h18v14H3z M8 2l4 4 4-4 M8 22h8',
 series:'M3 7h18v14H3z M6 3h12 M10 11l5 3-5 3z',
 anime:'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
 dorama:'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 13h6',
 lists:'M4 5h1 M9 5h11 M4 12h1 M9 12h11 M4 19h1 M9 19h11'
};
w.langaNavIcon=function(name,tv){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(tv&&tvPaths[name]||paths[name]||paths.movie)+'"/></svg>';};})(window);
