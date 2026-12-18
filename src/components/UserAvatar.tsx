import React from 'react';

interface UserAvatarProps {
  name: string;
  photo?: string | null;
  /** Tailwind size and text classes, such as "h-7 w-7 text-xs". */
  className?: string;
}

/** The person's photo, or the first letter of their name on tangerine. */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  photo,
  className = 'h-7 w-7 text-xs',
}) => {
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        className={`shrink-0 rounded-full object-cover ${className}`}
        draggable={false}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-[#fb6107] font-extrabold text-snow ${className}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
};

/** Crops a picked image to a centred square and shrinks it, so it fits in storage. */
export function photoToDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No canvas'));
        return;
      }
      ctx.drawImage(
        img,
        (img.naturalWidth - side) / 2,
        (img.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Not an image'));
    };
    img.src = url;
  });
}
