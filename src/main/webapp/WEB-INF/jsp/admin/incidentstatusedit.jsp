<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Incident Approval</title>
</head>
<body>

<jsp:include page="adminmenu.jsp" />
<jsp:include page="adminbanner.jsp" />

<h2 style="text-align:center; margin-top:50px;">All Incident Records</h2>

<div class="glass-container">

<table>
    <tr>
        <th>ID</th>
        <th>Date</th>
        <th>Location</th>
        <th>Description</th>
        <th>Status</th>
        <th>Action</th>
    </tr>

    <c:forEach var="inc" items="${incidentList}">
        <tr>
            <td>${inc.incidentid}</td>
            <td>${inc.date}</td>
            <td>${inc.location}</td>
            <td>${inc.description}</td>

            <td>
                <form action="${pageContext.request.contextPath}updatestatus" method="post">
                    <input type="hidden" name="id" value="${inc.incidentid}" />

                    <select name="status">
                        <option value="Pending"  ${inc.status=='Pending' ? 'selected' : ''}>Pending</option>
                        <option value="Approved" ${inc.status=='Approved' ? 'selected' : ''}>Approved</option>
                        <option value="Rejected" ${inc.status=='Rejected' ? 'selected' : ''}>Rejected</option>
                    </select>

                    <button type="submit">Update</button>
                </form>
            </td>

        </tr>
    </c:forEach>

</table>

</div>
</body>
</html>
