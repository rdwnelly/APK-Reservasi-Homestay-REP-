import React from "react";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  className?: string; // Additional custom classes for styling
  desc?: string; // Description text
}

const ComponentCard: React.FC<ComponentCardProps> = ({
  title,
  children,
  className = "",
  desc = "",
}) => {
  return (
    <div
      className={`rounded-3xl border border-papua-primary/10 bg-white text-papua-primary shadow-sm ${className}`}
    >
      {/* Card Header */}
      <div className="px-5 py-4 md:px-6 md:py-5">
        <h3 className="font-sans text-[15px] font-bold text-papua-primary leading-tight">
          {title}
        </h3>
        {desc && (
          <p className="mt-1 text-xs text-papua-primary/65 leading-snug">
            {desc}
          </p>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 border-t border-papua-primary/10 sm:p-5">
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
};

export default ComponentCard;
