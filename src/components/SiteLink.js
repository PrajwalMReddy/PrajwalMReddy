import React from 'react';
import { Link } from 'react-router-dom';
import { otherHostUrl } from '../utils/siteUrls';

/** A link between the public site and admin, which are on different hosts in production. */
const SiteLink = ({ to, as: LinkComponent = Link, children, ...props }) => {
    const url = otherHostUrl(to);
    return url
        ? <a href={url} {...props}>{children}</a>
        : <LinkComponent to={to} {...props}>{children}</LinkComponent>;
};

export default SiteLink;
