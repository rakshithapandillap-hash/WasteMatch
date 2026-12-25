const User = require('../models/User');
const { eligibleListing } = require('./quotationOffer');

async function contact(id, requireOptIn = false) {
  const business = await User.findOne({
    _id: id,
    role: 'business',
    isActive: true,
    reviewStatus: 'approved',
    ...(requireOptIn && { showBusinessPhone: true }),
  })
    .select('businessName phone')
    .lean();
  if (!business?.phone) return null;
  return { businessName: business.businessName, phone: business.phone };
}

function otherBusinessContact(item, actor) {
  return contact(
    String(item.buyer) === String(actor) ? item.supplier : item.buyer,
  );
}

async function listingContact(request, response) {
  const listing = await eligibleListing(request.params.id);
  response.json({
    success: true,
    data: await contact(listing.supplier._id, true),
  });
}

module.exports = { otherBusinessContact, listingContact };
