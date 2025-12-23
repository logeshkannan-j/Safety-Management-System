<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
    <%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Insert title here</title>
</head>
<body>
 <jsp:include page="adminmenu.jsp"></jsp:include>
 
 <h2 style="text-align:center;">Fire Extinguisher Checklist Records</h2>

<table border="1" cellpadding="10" style="margin:auto; width:80%;">
    <tr>
        <th>ID</th>
        <th>Location</th>
        <th>Pressure Gauge</th>
        <th>Pin Seal</th>
        <th>Hose</th>
        <th>Mounting</th>
        <th>Validity</th>
    </tr>

    <c:forEach var="x" items="${checklist}">
        <tr>
            <td>${x.id}</td>
            <td>${x.location}</td>
            <td>${x.pressureGauge}</td>
            <td>${x.pinSeal}</td>
            <td>${x.hoseCondition}</td>
            <td>${x.mounting}</td>
            <td>${x.validity}</td>
        </tr>
    </c:forEach>
 
</body>
</html>