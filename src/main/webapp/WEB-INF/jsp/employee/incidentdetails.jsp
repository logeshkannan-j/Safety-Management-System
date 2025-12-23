<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<!DOCTYPE html>

<html>
<head>
<meta charset="UTF-8">


<head>
    <title>Incident View</title>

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
            width: 100%;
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
            padding: 25px; /* Current padding */
            text-align: center;
        }
        }
        img {
            border-radius: 6px;
            box-shadow: 0 0 6px black;
        }
    </style>
</head>

<body>
<jsp:include page="employeemenu.jsp"></jsp:include>
<jsp:include page="employeebanner.jsp"></jsp:include>

<h2 class="text-white pt-5">All Incident Records</h2>

<div class="glass-container">

    <table>
        <thead>
        <tr class="text-center text-bold">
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
            <th>Image</th>
            
            
        </tr>
        </thead>

        <tbody>
        <c:forEach var="inc" items="${incident}">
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
                <td>
                    <c:if test="${not empty inc.imagesBase64}">
                        <img src="data:image/jpeg;base64,${inc.imagesBase64}" width="120" height="90" />
                    </c:if>
               
            </tr>
        </c:forEach>
        
        </tbody>
                   
    </table>

</div>

</body>
</html>
