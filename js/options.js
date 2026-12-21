/* Shared select options with tag colours, so the same status looks the same everywhere. */
(function () {
  const WP = (window.WP = window.WP || {});
  const o = (value, label, color) => ({ value, label, color });
  const OPT = (WP.OPT = {
    taskStatus: [o('todo', 'To do', 'gray'), o('doing', 'In progress', 'blue'), o('done', 'Done', 'green'), o('skip', 'Skipped', 'brown')],
    owners: [o('both', 'Both of us', 'purple'), o('groom', 'Groom', 'blue'), o('bride', 'Bride', 'pink'), o('parents', 'Parents', 'orange'), o('groomParents', "Groom's parents", 'brown'), o('brideParents', "Bride's parents", 'yellow')],
    taskCats: [o('venue', 'Venue', 'red'), o('sdm', '스드메 & attire', 'pink'), o('media', 'Photo/video', 'purple'), o('family', 'Family', 'orange'), o('guests', 'Guests', 'green'), o('abroad', 'Abroad', 'blue'), o('admin', 'Paperwork', 'gray'), o('money', 'Money', 'yellow'), o('day', 'Wedding day', 'brown'), o('after', 'After', 'gray')],
    vendorStatus: [o('idea', 'Idea', 'gray'), o('contacted', 'Contacted', 'blue'), o('quote', 'Quote in', 'yellow'), o('visited', 'Visited', 'purple'), o('booked', 'Booked', 'green'), o('rejected', 'Ruled out', 'red')],
    guestGroups: [o('family', 'Family & relatives', 'orange'), o('parents', "Parents' guests", 'brown'), o('friends', 'Friends', 'green'), o('school', 'School / lab', 'blue'), o('work', 'Work', 'purple'), o('church', 'Church', 'yellow'), o('abroad', 'Friends abroad', 'pink'), o('other', 'Other', 'gray')],
    rsvp: [o('unknown', 'No reply', 'gray'), o('yes', 'Attending', 'green'), o('maybe', 'Maybe', 'yellow'), o('no', 'Not attending', 'red')],
    invite: [o('mobile', 'Mobile', 'blue'), o('paper', 'Paper', 'brown'), o('both', 'Both', 'purple'), o('none', 'None', 'gray')],
    payKind: [o('deposit', 'Deposit', 'blue'), o('balance', 'Balance', 'purple'), o('full', 'Full', 'green'), o('extra', 'Extra (추가금)', 'orange'), o('refund', 'Refund', 'gray')],
    payStatus: [o('planned', 'Planned', 'yellow'), o('paid', 'Paid', 'green')],
    payer: [o('couple', 'Couple', 'purple'), o('groom', 'Groom', 'blue'), o('bride', 'Bride', 'pink'), o('groomParents', "Groom's parents", 'brown'), o('brideParents', "Bride's parents", 'yellow')],
    tripStatus: [o('idea', 'Idea', 'gray'), o('planned', 'Dates set', 'yellow'), o('booked', 'Booked', 'green'), o('done', 'Done', 'blue')],
    who: [o('both', 'Both', 'purple'), o('groom', 'Groom', 'blue'), o('bride', 'Bride', 'pink')],
    sideOf: [o('both', 'Both', 'purple'), o('groom', 'Groom side', 'blue'), o('bride', 'Bride side', 'pink')],
    venueStatus: [o('considering', 'Considering', 'gray'), o('eligibility', 'Checking eligibility', 'yellow'), o('tour', 'Tour booked', 'blue'), o('toured', 'Toured', 'purple'), o('applied', 'Applied / lottery', 'orange'), o('contracted', 'Contracted', 'green'), o('rejected', 'Ruled out', 'red')],
    decision: [o('undecided', 'Undecided', 'orange'), o('keep', 'Keep', 'green'), o('simplify', 'Simplify', 'yellow'), o('skip', 'Skip', 'gray')],
    hmStatus: [o('idea', 'Idea', 'gray'), o('shortlist', 'Shortlist', 'yellow'), o('chosen', 'Chosen', 'green'), o('no', 'No', 'red')],
    hmType: [o('flight', 'Flight', 'blue'), o('hotel', 'Hotel', 'purple'), o('activity', 'Activity', 'green'), o('transfer', 'Transfer', 'yellow'), o('other', 'Other', 'gray')],
    bookStatus: [o('todo', 'To book', 'gray'), o('booked', 'Booked', 'green'), o('paid', 'Paid', 'blue')],
    meetStatus: [o('idea', 'Idea', 'gray'), o('scheduled', 'Scheduled', 'yellow'), o('done', 'Done', 'green')],
    rating: [o('1', '★', 'gray'), o('2', '★★', 'gray'), o('3', '★★★', 'yellow'), o('4', '★★★★', 'orange'), o('5', '★★★★★', 'green')],
    level: [o('low', 'Low', 'green'), o('typ', 'Typical', 'gray'), o('high', 'High', 'red')],
  });
  WP.TASK_CATS = OPT.taskCats;
  WP.VENUE_STATUS = OPT.venueStatus;
  WP.PAYER_OPTS = [o('couple', 'Couple', 'purple'), o('groom', 'Groom side', 'blue'), o('bride', 'Bride side', 'pink'), o('half', '50 : 50', 'gray'), o('guests', 'By guest share', 'green')];
  WP.GROUP_COLOR_TAG = { ceremony: 'blue', sdm: 'orange', media: 'green', attire: 'yellow', family: 'pink', travel: 'green', other: 'purple', honeymoon: 'red' };
})();
