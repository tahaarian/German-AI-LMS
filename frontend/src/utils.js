const FA = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
/** 12 -> "۱۲" */
export const fa = (n) => String(n ?? '').replace(/\d/g, (d) => FA[+d])
