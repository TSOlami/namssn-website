import Resource from '../../models/resourceModel.js';
import User from '../../models/userModel.js';

const removeResource = async (resourceId, userId) => {
    try {
        const deletedResource = await Resource.deleteOne({_id: resourceId});
        if (userId) {
            await User.updateOne({ _id: userId }, { $pull: { resources: resourceId } });
        }
        
        console.log('Resource deleted successfully:', deletedResource);
    } catch (err) {
        console.log(err);
        throw err;
    }
};

export default removeResource;
