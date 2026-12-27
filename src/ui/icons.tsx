const paths = {
  menu: 'M4 7h16M4 12h16M4 17h10',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2 20.5 20.5',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  down: 'M6 9l6 6 6-6',
  chevron: 'M9 6l6 6-6 6',
  sort: 'M7 5v14M7 19l-3-3M7 19l3-3M13 7h7M13 12h5M13 17h3',
  folder: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6l2 2.5h7.4A2.5 2.5 0 0 1 21 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z',
  folderPlus: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6l2 2.5h7.4A2.5 2.5 0 0 1 21 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5zM12 10.5v5M9.5 13h5',
  file: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  share: 'M12 15V4M8 7.5 12 3.5l4 4M6 11.5H5v9h14v-9h-1',
  heart: 'M12 20S3.5 15 3.5 9a4.5 4.5 0 0 1 8.5-2.1A4.5 4.5 0 0 1 20.5 9c0 6-8.5 11-8.5 11z',
  repeat: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4',
  download: 'M12 4v11M8 11.5l4 4 4-4M5 20h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7',
  edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5z',
  copy: 'M9 9h10v11H9zM15 9V5H5v11h4',
  move: 'M5 12h13M13 7l5 5-5 5',
  refresh: 'M20 11a8 8 0 1 0-1.5 6M20 5v6h-6',
  settings: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  send: 'M20.5 3.5 10 14M20.5 3.5 14 20.5 10 14 3.5 10z',
};
const solid = {
  play: 'M8 5.2c0-.8.9-1.3 1.6-.9l10 6.8c.6.4.6 1.3 0 1.7l-10 6.8c-.7.5-1.6 0-1.6-.8z',
  pause: 'M7.5 5h2.5a.8.8 0 0 1 .8.8v12.4a.8.8 0 0 1-.8.8H7.5a.8.8 0 0 1-.8-.8V5.8a.8.8 0 0 1 .8-.8zM14 5h2.5a.8.8 0 0 1 .8.8v12.4a.8.8 0 0 1-.8.8H14a.8.8 0 0 1-.8-.8V5.8A.8.8 0 0 1 14 5z',
  next: 'M5 6.2c0-.8.9-1.3 1.6-.8l8.9 5.8c.6.4.6 1.2 0 1.6l-8.9 5.8c-.7.5-1.6 0-1.6-.8zM17.5 5h1.5v14h-1.5z',
  previous: 'M19 6.2c0-.8-.9-1.3-1.6-.8l-8.9 5.8c-.6.4-.6 1.2 0 1.6l8.9 5.8c.7.5 1.6 0 1.6-.8zM5 5h1.5v14H5z',
};

export type IconName = keyof typeof paths | keyof typeof solid;

export function Icon({ name, size = 22, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  const isSolid = name in solid;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={isSolid || filled ? 'currentColor' : 'none'}
      stroke={isSolid ? 'none' : 'currentColor'}
      strokeWidth={name === 'more' ? 2.6 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={isSolid ? solid[name as keyof typeof solid] : paths[name as keyof typeof paths]} />
    </svg>
  );
}
