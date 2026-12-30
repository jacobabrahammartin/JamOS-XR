// #region More-card icon manifest
export const MORE_CARD_ICON_FILES = Object.freeze([
    Object.freeze({ key: 'unity', label: 'Unity', file: 'unity.png' }),
    Object.freeze({ key: 'ux', label: 'UX', file: 'ux.png' }),
    Object.freeze({ key: '3d', label: '3D modeling', file: '3d.png' }),
    Object.freeze({ key: 'curriculum', label: 'Curriculum design', file: 'curriculum.png' }),
]);

export const MORE_CARD_ICON_URLS = Object.freeze(
    MORE_CARD_ICON_FILES.map(({ file }) => new URL(`../../projects_subdirs/_menu_icons/${file}`, import.meta.url).href),
);
// #endregion
