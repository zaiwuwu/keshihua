/** 简化的「对话气泡」图标（不使用微信商标图形） */
export default function WeChatIcon({ size = 20, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 4C5.13 4 2 6.69 2 10c0 1.86.99 3.52 2.54 4.62L4 17l2.73-1.37c.7.2 1.46.33 2.27.37"
        stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      />
      <path
        d="M15.5 9C11.91 9 9 11.24 9 14s2.91 5 6.5 5c.62 0 1.22-.07 1.78-.2L20 20l-.6-2.2C21 16.9 22 15.53 22 14c0-2.76-2.91-5-6.5-5Z"
        stroke={color} strokeWidth="1.8" strokeLinejoin="round"
      />
    </svg>
  );
}
