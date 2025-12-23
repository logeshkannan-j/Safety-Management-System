<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Menu</title>


<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">

</head>
<body>

<div>
<nav class="navbar navbar-expand-lg navbar-dark bg-dark"> 
    <div class="container-fluid">
        <div class="collapse navbar-collapse" id="navbarNav">
            
            <ul class="navbar-nav">
                <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/employee/employeehome">Home</a></li>
                <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/employee/personaldetails">Employee Details</a></li>
                 <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/employee/incidentdetails">Incident Details</a></li>
               
            </ul>
            
            <ul class="navbar-nav ms-auto">
                <li class="nav-item dropdown">
                    <a class="nav-link text-white"  href="http://localhost:8080/employeelogin"  role="button" >Logout
                    </a>
                </li>
           </ul>
        </div>
    </div>
</nav>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
</div>
</body>
</html>
