/** Empty, error and offline messages for the resource screens. */
const ResourceNotice = ({ title, children, action }) => (
	<div className="py-16 text-center">
		<h2 className="text-lg font-medium text-gray-900">{title}</h2>
		{children && <p className="mx-auto mt-2 max-w-sm text-gray-700">{children}</p>}
		{action && <div className="mt-5 flex justify-center">{action}</div>}
	</div>
);

export default ResourceNotice;
