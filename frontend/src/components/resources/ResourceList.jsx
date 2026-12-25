import ResourceItem from "./ResourceItem";

const ResourceList = ({ resources, ...itemProps }) => (
	<ul className="divide-y divide-gray-200">
		{resources.map((resource) => <ResourceItem key={resource.id} resource={resource} {...itemProps} />)}
	</ul>
);

export default ResourceList;
