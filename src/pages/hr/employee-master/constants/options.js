/* Static option lists + initial form state */

export const GENDER_OPTIONS = ["Male", "Female", "Other"];
export const STATUS_OPTIONS = ["Active", "On Leave", "Notice Period", "Relieved", "Terminated"];
export const ADDRESS_TYPE_OPTIONS = ["Current", "Permanent", "Other"];
export const DOCUMENT_TYPE_OPTIONS = ["Aadhaar", "PAN", "Passport", "Driving License", "Voter ID", "Other"];
export const ASSET_STATUS_OPTIONS = ["Assigned", "Returned", "Damaged", "Lost"];

/* Master dropdowns (branch, department, designation, category, employment type,
   shift, attendance rule) come from the API — see hooks/useMasters.js. */

export const LOGIN_ROLE_OPTIONS = [
    { id: "4", name: "Employee" },
    { id: "5", name: "Manager" },
    { id: "3", name: "HR" }
];

export const COUNTRY_OPTIONS = ["India", "United States", "United Kingdom", "United Arab Emirates", "Australia"];

export const STATES_BY_COUNTRY = {
    India: ["Karnataka", "West Bengal", "Maharashtra", "Delhi", "Tamil Nadu", "Telangana", "Odisha", "Gujarat"],
    "United States": ["California", "New York", "Texas", "Illinois", "Washington"],
    "United Kingdom": ["England", "Scotland", "Wales", "Northern Ireland"],
    "United Arab Emirates": ["Dubai", "Abu Dhabi", "Sharjah"],
    Australia: ["New South Wales", "Victoria", "Queensland", "Western Australia"]
};

export const CITIES_BY_STATE = {
    Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi"],
    "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Siliguri"],
    Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik"],
    Delhi: ["New Delhi", "Dwarka", "Rohini"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai"],
    Telangana: ["Hyderabad", "Warangal"],
    Odisha: ["Bhubaneswar", "Cuttack", "Rourkela"],
    Gujarat: ["Ahmedabad", "Surat", "Vadodara"],
    California: ["Los Angeles", "San Francisco", "San Diego"],
    "New York": ["New York City", "Buffalo", "Albany"],
    Texas: ["Houston", "Austin", "Dallas"],
    Illinois: ["Chicago", "Springfield"],
    Washington: ["Seattle", "Spokane"],
    England: ["London", "Manchester", "Birmingham"],
    Scotland: ["Edinburgh", "Glasgow"],
    Wales: ["Cardiff", "Swansea"],
    "Northern Ireland": ["Belfast"],
    Dubai: ["Dubai City"],
    "Abu Dhabi": ["Abu Dhabi City"],
    Sharjah: ["Sharjah City"],
    "New South Wales": ["Sydney", "Newcastle"],
    Victoria: ["Melbourne", "Geelong"],
    Queensland: ["Brisbane", "Gold Coast"],
    "Western Australia": ["Perth"]
};

const currentFilterYear = new Date().getFullYear();
export const YEAR_OPTIONS = Array.from({ length: 12 }, (_, i) => String(currentFilterYear - i));

export const TAB_ORDER = ["personal", "address", "bank", "emergency", "education", "experience", "document", "asset"];

export const INITIAL_EMPLOYEE_FORM = {
    EmployeeId: null,
    EmployeeCode: "",
    FirstName: "",
    MiddleName: "",
    LastName: "",
    Gender: "Male",
    DOB: "",
    Mobile: "",
    OfficialEmail: "",
    PersonalEmail: "",
    BranchId: "",
    DepartmentId: "",
    DesignationId: "",
    CategoryId: "",
    EmploymentTypeId: "",
    ShiftId: "",
    AttendanceRuleId: "",
    ReportingManagerId: "",
    JoiningDate: "",
    ConfirmationDate: "",
    Status: "Active",
    PhotoPath: "",
    IsActive: true,
    HasLogin: false
};
