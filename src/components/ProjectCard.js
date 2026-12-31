import React, {useState} from 'react';

/** Stands in for a project's image when it has none, or when it can't be loaded. */
const DefaultImage = () => (
    <span className="project-image project-image-default" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/>
            <path d="M4 7.5l8 4.5 8-4.5M12 12v9M8 5.25l8 4.5"/>
        </svg>
    </span>
);

const ProjectCard = ({title, image, description, link, linkText}) => {
    const [failedImage, setFailedImage] = useState(null);
    const content = (
        <>
            <h1 className="project-title">{title}</h1>
            {image && image !== failedImage
                ? <img className="project-image" src={image} alt={title} width="64" height="64" loading="lazy" onError={() => setFailedImage(image)}/>
                : <DefaultImage/>}
            <p className="project-text">{description}</p>
        </>
    );

    return (
        <div className="project-info">
            {link ? (
                <a className="project-link" href={link} target="_blank" rel="noopener noreferrer">
                    {content}
                </a>
            ) : content}
        </div>
    );
};

export default ProjectCard; 