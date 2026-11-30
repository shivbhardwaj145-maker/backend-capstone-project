import { label } from '../api.js';
export const StatusBadge = ({ s }) => <span className={`tag st-${s}`}>{label(s)}</span>;
export const PriorityBadge = ({ p }) => <span className={`tag pr-${p}`}>{p}</span>;
