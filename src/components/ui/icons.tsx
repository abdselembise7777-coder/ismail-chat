import type { ReactNode, SVGProps } from "react";

/** A small set drawn for a right-to-left interface: "back" points right and "send" points left. */
function icon(shapes: ReactNode) {
  return function Icon({ className = "size-6", ...props }: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
        className={className}
        {...props}
      >
        {shapes}
      </svg>
    );
  };
}

export const ChatIcon = icon(
  <path d="M6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H17v4.200L12 16H6.500A2.500 2.500 0 0 1 4 13.500v-7A2.500 2.500 0 0 1 6.500 4Z" />,
);
export const ContactsIcon = icon(
  <>
    <circle cx="14" cy="8.500" r="3.700" />
    <path d="M7.200 19.500a6.800 6.800 0 0 1 13.600 0" />
    <path d="M7.600 5.300a3.700 3.700 0 0 0 0 6.400M3.200 18.600a6.800 6.800 0 0 1 2.300-4.300" />
  </>,
);
export const ProfileIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3.100" />
    <path d="M6.300 18.900a6.400 6.400 0 0 1 11.400 0" />
  </>,
);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const PhoneIcon = icon(
  <path d="M6.200 3.800h2.700l1.700 4.200-2.100 1.500a12.500 12.500 0 0 0 6 6l1.500-2.100 4.200 1.700v2.700a2.300 2.300 0 0 1-2.500 2.300A16.300 16.300 0 0 1 3.900 6.300a2.300 2.300 0 0 1 2.300-2.500Z" />,
);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="6.500" />
    <path d="m16 16 4 4" />
  </>,
);
export const SendIcon = icon(<path d="M3.500 12 20.500 4.500 17 12l3.500 7.500L3.500 12ZM17 12h-6" />);
export const BackIcon = icon(<path d="M4.500 12h15M13 5.500l6.500 6.500-6.500 6.500" />);
export const MoreIcon = icon(
  <g fill="currentColor" stroke="none">
    <circle cx="12" cy="5.500" r="1.700" />
    <circle cx="12" cy="12" r="1.700" />
    <circle cx="12" cy="18.500" r="1.700" />
  </g>,
);
export const EditIcon = icon(<path d="m4 20 1.200-4.300L16.300 4.600a2 2 0 0 1 2.800 0l.300.300a2 2 0 0 1 0 2.800L8.300 18.800 4 20ZM14.300 6.700l3 3" />);
export const TrashIcon = icon(
  <path d="M4.500 7h15M9.300 7V4.500h5.400V7M6.500 7l.8 12.500h9.400L17.500 7M10.500 11v5M13.500 11v5" />,
);
export const CopyIcon = icon(
  <>
    <rect x="8.500" y="8.500" width="11" height="11" rx="2.200" />
    <path d="M15.500 8.500V6.700a2.200 2.200 0 0 0-2.200-2.200H6.700a2.200 2.200 0 0 0-2.200 2.200v6.600a2.200 2.200 0 0 0 2.200 2.200h1.800" />
  </>,
);
export const CheckIcon = icon(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const DoubleCheckIcon = icon(<path d="m2.500 12.500 4.500 4.500 9-9.500M12.500 17l9-9.500" />);
export const ClockIcon = icon(
  <>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7.500V12l3 2" />
  </>,
);
export const CloseIcon = icon(<path d="m6 6 12 12M18 6 6 18" />);
export const EyeIcon = icon(
  <>
    <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" />
    <circle cx="12" cy="12" r="2.900" />
  </>,
);
export const EyeOffIcon = icon(
  <>
    <path d="M9.500 5.900A8.700 8.700 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.600 3.300M6.200 7.500A16.400 16.400 0 0 0 2.500 12S6 18.500 12 18.500a8.900 8.900 0 0 0 4.300-1.100" />
    <path d="M10 10a2.900 2.900 0 0 0 4 4M4 4l16 16" />
  </>,
);
export const SignOutIcon = icon(<path d="M14 4.500h3.500A2 2 0 0 1 19.500 6.500v11a2 2 0 0 1-2 2H14M14 12H4.500M8.500 7.500 4 12l4.500 4.500" />);
export const WarningIcon = icon(<path d="M12 4 2.800 19.500h18.400L12 4ZM12 10v4.300M12 17v.100" />);
export const NoteIcon = icon(<path d="M6.500 4.500h11v15L12 15.700l-5.500 3.800v-15Z" />);
export const DownIcon = icon(<path d="M12 5v14M5.500 12.500 12 19l6.500-6.500" />);
