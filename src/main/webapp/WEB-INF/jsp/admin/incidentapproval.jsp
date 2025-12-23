	<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
	<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
	
	<html>
	<head>
	<meta charset="UTF-8">
	<title>Incident Approval</title>
	
	<style>
	    body {
	        margin: 0;
	        padding: 0;
	        background: linear-gradient(to right, #1f1c2c, #928dab);
	        font-family: Arial, sans-serif;
	        color: white;
	    }
	    h2 {
	        text-align: center;
	        font-weight: 700;
	        margin-top: 120px;
	        text-shadow: 0 0 6px black;
	    }
	    .glass-container {
	        width: 95%;
	        margin: 20px auto;
	        backdrop-filter: blur(12px);
	        background: rgba(255, 255, 255, 0.10);
	        padding: 25px;
	        border-radius: 15px;
	        box-shadow: 0 10px 35px rgba(0, 0, 0, 0.35);
	        border: 1px solid rgba(255, 255, 255, 0.25);
	    }
	    table {
	        width: 100%;
	        border-collapse: collapse;
	        color: white;
	        font-size: 14px;
	    }
	    th, td {
	        border: 1px solid rgba(255,255,255,0.3);
	        padding: 10px;
	        text-align: center;
	    }
	</style>
	</head>
	
	<body>
	
	<jsp:include page="adminmenu.jsp" />
	<jsp:include page="adminbanner.jsp" />
	
	<h2>All Incident Records</h2>
	<div class="glass-container">

    <table>
        <thead>
        <tr>
            <th>ID</th>
            <th>Date</th>
            <th>Time</th>
            <th>Location</th>
            <th>Description</th>
            <th>Category</th>
            <th>Injury</th>
            <th>Uploaded By</th>
            <th>Contact</th>
            <th>Witness</th>
            <th>Action Taken</th>
            <th>Status</th>
            <th>Image</th>
            <th>Action</th>
        </tr>
        </thead>

        <tbody>
        <c:forEach var="inc" items="${incidentList}">
            <tr>
                <td>${inc.incidentid}</td>
                <td>${inc.date}</td>
                <td>${inc.time}</td>
                <td>${inc.location}</td>
                <td>${inc.description}</td>
                <td>${inc.category}</td>
                <td>${inc.injury}</td>
                <td>${inc.uploadedby}</td>
                <td>${inc.contactno}</td>
                <td>${inc.witnessdetails}</td>
                <td>${inc.actiontaken}</td>
                <td>${inc.status}</td>

                <td>
                    <c:if test="${not empty inc.imagesBase64}">
                        <img src="data:image/jpeg;base64,${inc.imagesBase64}" width="120" height="90" />
                    </c:if>
                </td>

                <td>
                    <form method="post" action="/admin/incidentstatusedit">
                        <input type="hidden" value="${inc.incidentid}" name="incidentid">
                        <button>Edit</button>
                    </form>
                </td>
            </tr>
        </c:forEach>
        </tbody>

    </table>

</div>
	</body>
	</html>
