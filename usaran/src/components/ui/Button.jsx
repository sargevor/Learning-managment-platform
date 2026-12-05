import { Link } from 'react-router-dom';
import { cx } from '../../lib/format';

 

function classes({ variant = 'primary', size = 'md', block, iconOnly }, extra) {
  return cx('btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, block && 'btn--block', iconOnly && 'btn--icon', extra);
}

export function Button({ variant, size, icon, iconRight, block, iconOnly, className, children, type = 'button', ...rest }) {
  return (
    <button type={type} className={classes({ variant, size, block, iconOnly }, className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, iconRight, block, iconOnly, className, children, ...rest }) {
  return (
    <Link className={classes({ variant, size, block, iconOnly }, className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}
