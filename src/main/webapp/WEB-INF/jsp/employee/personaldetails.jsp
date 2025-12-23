<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>


<!DOCTYPE html>
<html>
<head>
    <title>Employee Details</title>

    <!-- Bootstrap 5 -->
    <link 
        href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" 
        rel="stylesheet">

    <style>
        /* Full background image */
        body {
            margin: 0;
            padding: 0;
            background: url("yourimage.jpg") no-repeat center center fixed;
            background-size: cover;
            font-family: Arial, sans-serif;
        }

        /* Transparent Glass Box */
        .glass-container {
            margin: 20px auto;
            width: 95%;
            backdrop-filter: blur(10px);
            background: rgba(255, 255, 255, 0.12);
            padding: 25px;
            border-radius: 15px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.25);
            border: 1px solid rgba(255,255,255,0.2);
        }

        h2 {
            text-align: center;
            color: white;
            font-weight: 700;
            margin-top: 15px;
            margin-bottom: 20px;
            text-shadow: 0 0 5px black;
        }

        table {
            color: white;
            font-weight: 500;
        }

        .table thead {
            background: rgba(0, 0, 0, 0.55);
        }

        .table-hover tbody tr:hover {
            background: rgba(255, 255, 255, 0.25);
        }
    </style>
</head>
<body>

<!-- Included menu + banner -->
<jsp:include page="employeemenu.jsp"></jsp:include>
<jsp:include page="employeebanner.jsp"></jsp:include>

<div class="container">

    <div class="glass-container">

        <h2 class="text-white">Employee Details</h2>

        <table class="table table-bordered table-hover text-center align-middle">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>DOB</th>
                    <th>Gender</th>
                    <th>Address</th>
                    <th>Mobile</th>
                    <th>Emergency Contact</th>
                    <th>Blood Group</th>
                    <th>Designation</th>
                </tr>
            </thead>

            <tbody>
                <c:forEach var="emp" items="${employees}">
                    <tr>
                        <td>${emp.eid}</td>
                        <td>${emp.name}</td>
                        <td>${emp.dateofbirth}</td>
                        <td>${emp.gender}</td>
                        <td>${emp.address}</td>
                        <td>${emp.mobileno}</td>
                        <td>${emp.emergencycontactnum}</td>
                        <td>${emp.bloodgroup}</td>
                        <td>${emp.designation}</td>
                    </tr>
                </c:forEach>
            </tbody>
        </table>

    </div>
</div>

</body>
</html>
