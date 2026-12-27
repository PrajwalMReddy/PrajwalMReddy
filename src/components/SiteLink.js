import React from 'react';
import { Link } from 'react-router-dom';
import { isOtherHost, siteHref } from '../utils/siteUrls';

/** A link from admin to the public site, which is on another host in production. */
const SiteLink = ({ to, children, ...props }) => {
    const href = siteHref(to);
    return isOtherHost(href)
        ? <a href={href} {...props}>{children}</a>
        : <Link to={to} {...props}>{children}</Link>;
};

export default SiteLink;
