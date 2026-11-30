export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRelativeVerified(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Recently checked';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Verified just now';
  if (diffMins < 60) return `Checked ${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Checked ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `Checked ${diffDays}d ago`;
}

export function getPlatformBadgeStyle(platform: 'Flipkart' | 'Myntra' | 'Alibaba'): {
  bg: string;
  text: string;
  dot: string;
} {
  switch (platform) {
    case 'Flipkart':
      return {
        bg: 'bg-[#EEF4FF]',
        text: 'text-[#1D4ED8]',
        dot: 'bg-[#2563EB]',
      };
    case 'Myntra':
      return {
        bg: 'bg-[#FDF0F5]',
        text: 'text-[#BE185D]',
        dot: 'bg-[#DB2777]',
      };
    case 'Alibaba':
      return {
        bg: 'bg-[#FFF3EC]',
        text: 'text-[#C2410C]',
        dot: 'bg-[#EA580C]',
      };
  }
}
