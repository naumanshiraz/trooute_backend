const success = (res, data = [], message, status = 200) => {
    res.status(status).json({
      success: true,
      data,
      message,
    });
  };
  
  const successWithoutData = (res, message, status = 200) => {
    res.status(status).json({
      success: true,
      message,
    });
  };
  const successWithToken = (res, token, message, data = [], status = 200) => {
    res.status(status).json({
      success: true,
      token,
      data,
      message,
    });
  };
  const failure = (res, message, status = 400) => {
    res.status(status).json({
      success: false,
      message,
    });
  };
  

  // Monday - 03 August 2023
  function formatDateToCustomString(dateString) {
    const date = new Date(dateString); // Convert the date string to a JavaScript Date object
    
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  
    const dayOfWeek = daysOfWeek[date.getDay()]; // Use getDay() instead of getUTCDay()
    const dayOfMonth = date.getDate(); // Use getDate() instead of getUTCDate()
    const month = months[date.getMonth()]; // Use getMonth() instead of getUTCMonth()
    const year = date.getFullYear(); // Use getFullYear() instead of getUTCFullYear()
  
    return `${dayOfWeek} - ${dayOfMonth} ${month} ${year}`;
  }
  

  function formatCustomStringToDate(dateString){

    const [, dayOfWeek, dayOfMonth, monthName, year] = dateString.match(/([a-zA-Z]+) - (\d{2}) ([a-zA-Z]+) (\d{4})/);


    // Map month name to its numerical value
    const monthMap = {
      January: 0,
      February: 1,
      March: 2,
      April: 3,
      May: 4,
      June: 5,
      July: 6,
      August: 7,
      September: 8,
      October: 9,
      November: 10,
      December: 11
    };

    // Construct a new UTC Date object using components
    const parsedDate = new Date(Date.UTC(year, monthMap[monthName], dayOfMonth));
    return parsedDate;
  }

module.exports = {
    success,
    successWithoutData,
    successWithToken,
    failure,
    formatCustomStringToDate,
    formatDateToCustomString
  };